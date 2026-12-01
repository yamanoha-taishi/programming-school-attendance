<?php

namespace App\Http\Requests\Concerns;

use App\Support\PersonName;

/**
 * フォームの入力チェックの前に、名前（name）と名前カナ（name_kana）を PersonName でそろえる。
 * 保護者・生徒・スタッフの登録・編集、プロフィール設定の FormRequest で使う。
 *
 * そろえた結果が空になったとき（空白だけを入力したとき）は null にする
 * （名前は「入力してください」のエラーになり、名前カナは未入力として保存する）。
 *
 * FormRequest でほかの前処理も要るときは、自分の prepareForValidation() を書き、
 * その中から normalizePersonName() を呼ぶ（クラスのメソッドがトレイトのものより優先される）。
 */
trait NormalizesPersonName
{
    protected function prepareForValidation(): void
    {
        $this->normalizePersonName();
    }

    protected function normalizePersonName(): void
    {
        $normalized = [];

        $name = $this->input('name');
        if (is_string($name)) {
            $normalized['name'] = PersonName::name($name);
        }

        $kana = $this->input('name_kana');
        if (is_string($kana)) {
            $normalized['name_kana'] = PersonName::kana($kana);
        }

        $this->merge(array_map(
            fn (string $value): ?string => $value === '' ? null : $value,
            $normalized,
        ));
    }
}
