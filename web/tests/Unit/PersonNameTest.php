<?php

namespace Tests\Unit;

use App\Support\PersonName;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class PersonNameTest extends TestCase
{
    /**
     * @return array<string, array{string, string}>
     */
    public static function names(): array
    {
        return [
            '全角の空白は半角にする' => ['山田　花子', '山田 花子'],
            '続いた空白は1つにまとめる' => ['山田 　 花子', '山田 花子'],
            '前後の空白を取る' => ['　山田 花子 ', '山田 花子'],
            '空白が無いときはそのまま' => ['山田はなこ', '山田はなこ'],
            'ひらがなはカタカナにしない' => ['やまだ　はなこ', 'やまだ はなこ'],
            '空白だけなら空になる' => ['　 　', ''],
        ];
    }

    #[DataProvider('names')]
    public function test_name_squishes_spaces(string $input, string $expected): void
    {
        $this->assertSame($expected, PersonName::name($input));
    }

    /**
     * @return array<string, array{string, string}>
     */
    public static function kanas(): array
    {
        return [
            'ひらがなは全角カタカナにする' => ['やまだ はなこ', 'ヤマダ ハナコ'],
            '半角カナは全角カタカナにする' => ['ﾔﾏﾀﾞ ﾊﾅｺ', 'ヤマダ ハナコ'],
            '空白をそろえる' => ['　ヤマダ　　ハナコ ', 'ヤマダ ハナコ'],
            '空白だけなら空になる' => ['　 　', ''],
        ];
    }

    #[DataProvider('kanas')]
    public function test_kana_converts_to_katakana_and_squishes_spaces(string $input, string $expected): void
    {
        $this->assertSame($expected, PersonName::kana($input));
    }
}
