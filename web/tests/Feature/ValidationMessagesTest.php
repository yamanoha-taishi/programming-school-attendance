<?php

namespace Tests\Feature;

use App\Models\Guardian;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Validator;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * 入力チェックの文（lang/ja/validation.php）。
 * アプリで使っている Laravel の標準の決まりのどれで止まっても、英語の文が出ないことを確かめる
 */
class ValidationMessagesTest extends TestCase
{
    use RefreshDatabase;

    /**
     * @return array<string, array{0: mixed, 1: string}>
     */
    public static function rules(): array
    {
        return [
            'required' => [null, 'required'],
            'required_if' => [null, 'required_if:other,1'],
            'prohibited' => ['x', 'prohibited'],
            'string' => [['x'], 'string'],
            'integer' => ['abc', 'integer'],
            'in' => ['x', 'in:a,b'],
            'exists' => [999999, 'exists:guardians,id'],
            'email' => ['abc', 'email'],
            'max' => ['あいう', 'max:2'],
            'min' => ['あ', 'min:2'],
            'digits' => ['12', 'digits:4'],
            'regex' => ['abc', 'regex:/^[0-9]+$/'],
            'date' => ['abc', 'date'],
            'date_format' => ['2026/12', 'date_format:Y-m'],
            'after_or_equal' => ['2026-01-01', 'after_or_equal:2026-02-01'],
            'before_or_equal' => ['2026-03-01', 'before_or_equal:2026-02-01'],
            'confirmed' => ['abc', 'confirmed'],
            'same' => ['abc', 'same:other'],
            'unique' => ['0001', 'unique:guardians,member_code'],
            'boolean' => ['abc', 'boolean'],
        ];
    }

    #[DataProvider('rules')]
    public function test_standard_rules_have_japanese_messages(mixed $value, string $rule)
    {
        app()->setLocale('ja');

        $data = ['field' => $value, 'other' => '1'];

        if ($rule === 'unique:guardians,member_code') {
            Guardian::factory()->create(['member_code' => '0001']);
        }

        $validator = Validator::make($data, ['field' => [$rule]]);

        $this->assertTrue($validator->fails());

        $message = $validator->errors()->first('field');

        // 文の中に、日本語（ひらがな・カタカナ・漢字）がある。翻訳が無いと「validation.xxx」や英語の文になる
        $this->assertMatchesRegularExpression('/[\x{3040}-\x{30ff}\x{4e00}-\x{9fff}]/u', $message, "{$rule}: {$message}");
        $this->assertStringNotContainsString('validation.', $message);
    }

    public function test_date_format_message_does_not_show_format_symbols()
    {
        app()->setLocale('ja');

        $validator = Validator::make(
            ['field' => '2026/12'],
            ['field' => ['date_format:Y-m']],
            [],
            ['field' => '月'],
        );

        // 書式の記号（Y-m など）は使う人に分からないので、文に出さない
        $this->assertSame('月は正しい日付の形で入力してください。', $validator->errors()->first('field'));
    }
}
