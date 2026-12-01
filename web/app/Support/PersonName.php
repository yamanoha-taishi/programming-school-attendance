<?php

namespace App\Support;

/**
 * 人の名前（name）と名前カナ（name_kana）を、保存する前にそろえる。
 * 保護者・生徒・スタッフの登録・編集、プロフィール設定で共通に使う
 * （フォームの入力チェックからは NormalizesPersonName トレイトを使う）。
 *
 * - 全角の空白は半角にし、続いた空白は1つにまとめ、前後の空白を取る
 * - 名前カナは、ひらがな・半角カナを全角カタカナにそろえる
 */
final class PersonName
{
    /**
     * 名前の空白をそろえる。例：「　山田　　花子 」→「山田 花子」
     */
    public static function name(string $value): string
    {
        return self::squishSpaces(mb_convert_kana($value, 's'));
    }

    /**
     * 名前カナを全角カタカナにし、空白をそろえる。例：「やまだ　ﾊﾅｺ」→「ヤマダ ハナコ」
     */
    public static function kana(string $value): string
    {
        return self::squishSpaces(mb_convert_kana($value, 'KVCs'));
    }

    /**
     * 続いた空白を半角1つにまとめ、前後の空白を取る
     */
    private static function squishSpaces(string $value): string
    {
        return trim((string) preg_replace('/\s+/u', ' ', $value));
    }
}
