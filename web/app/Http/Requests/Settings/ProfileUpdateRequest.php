<?php

namespace App\Http\Requests\Settings;

use App\Http\Requests\Concerns\NormalizesPersonName;
use App\Models\Guardian;
use App\Models\Staff;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * プロフィール設定の基本情報（profile.update）の入力チェック。
 * ログイン中の保護者・スタッフ本人の名前・名前カナ・メールアドレスを受け取る。
 */
class ProfileUpdateRequest extends FormRequest
{
    // 名前・名前カナの空白を半角1つにそろえ、カナを全角カタカナにしてからチェックする
    use NormalizesPersonName;

    /**
     * @return array<string, array<int, ValidationRule|string|object>>
     */
    public function rules(): array
    {
        /** @var Guardian|Staff $user */
        $user = $this->user();
        $isStaff = $user instanceof Staff;

        return [
            'name' => ['required', 'string', 'max:255'],
            // スタッフの名前カナは必須、保護者は任意（テーブル定義書）
            'name_kana' => [
                $isStaff ? 'required' : 'nullable',
                'string',
                'max:255',
                'regex:/^[ァ-ヶー ]+$/u',
            ],
            // 任意。空にして保存すると未登録（NULL）に戻る。
            // 重複は、ログイン中の人と同じテーブルの、削除されていない人の中だけで比べる
            // （保護者とスタッフで同じアドレスは使える）
            'email' => [
                'nullable',
                'string',
                'email',
                'max:255',
                Rule::unique($user::class)
                    ->whereNull('deleted_at')
                    ->ignore($user->id),
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        $other = $this->user() instanceof Staff ? 'スタッフ' : '保護者';

        return [
            'name_kana.regex' => '名前カナは全角カタカナで入力してください。',
            'email.unique' => "このメールアドレスは、ほかの{$other}が使っています。",
        ];
    }

    /**
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'name' => '名前',
            'name_kana' => '名前カナ',
        ];
    }
}
